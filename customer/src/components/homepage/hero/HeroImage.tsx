import { useId } from 'react';
import type { HeroSlideImageConfig } from './heroSlidesConfig';

const ORGANIC_MASK_PATH_NORMALIZED =
  'M 0.0233 0.4886 C 0.0367 0.2909, 0.1917 0.1682, 0.3750 0.1455 C 0.5167 0.1273, 0.6133 0.0318, 0.7333 0.0318 C 0.8800 0.0318, 0.9733 0.1773, 0.9800 0.4432 C 0.9867 0.6636, 0.9700 0.8091, 0.9200 0.8818 C 0.8500 0.9818, 0.5250 0.9864, 0.2250 0.9409 C 0.0767 0.9182, 0.0133 0.7227, 0.0233 0.4886 Z';

const ORGANIC_BORDER_PATH_VIEWBOX =
  'M 14 215 C 22 128, 115 74, 225 64 C 310 56, 368 14, 440 14 C 528 14, 584 78, 588 195 C 592 292, 582 356, 552 388 C 510 432, 315 434, 135 414 C 46 404, 8 318, 14 215 Z';

export function HeroImage({
  image,
  prioritizeLoad,
}: {
  image: HeroSlideImageConfig;
  prioritizeLoad: boolean;
}) {
  const clipId = `hero-organic-clip-${useId().replace(/:/g, '')}`;

  return (
    <div className="relative flex w-full items-center justify-center">
      {/* Shared fixed-dimension organic laboratory photo container across all slides */}
      <div className="relative h-[235px] w-full max-w-[330px] drop-shadow-[0_18px_32px_rgba(184,128,0,0.22)] sm:h-[310px] sm:max-w-[440px] md:h-[300px] md:w-[400px] md:max-w-none lg:h-[340px] lg:w-[410px] xl:h-[385px] xl:w-[495px] min-[1400px]:h-[415px] min-[1400px]:w-[555px] 2xl:h-[435px] 2xl:w-[590px]">
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path d={ORGANIC_MASK_PATH_NORMALIZED} />
            </clipPath>
          </defs>
        </svg>

        <div
          className="h-full w-full overflow-hidden bg-[#FFF1B8]"
          style={{ clipPath: `url(#${clipId})` }}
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

        {/* Crisp white organic outline matching reference shape */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 440"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <path
            d={ORGANIC_BORDER_PATH_VIEWBOX}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}
