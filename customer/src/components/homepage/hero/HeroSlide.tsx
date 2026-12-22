import { HeroDetailsBlock, HeroHeadingBlock } from './HeroContent';
import { HeroImage } from './HeroImage';
import type { HeroSlideConfig } from './heroSlidesConfig';

export function HeroSlide({
  slide,
  prioritizeImage,
}: {
  slide: HeroSlideConfig;
  prioritizeImage: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-[44fr_56fr] md:items-center md:gap-6 lg:h-full lg:grid-cols-[30fr_43fr] lg:gap-7 xl:gap-9">
      {/* Left content column (splits around image on small mobile via display:contents) */}
      <div className="contents md:col-start-1 md:row-start-1 md:flex md:flex-col md:justify-center">
        <div className="order-1">
          <HeroHeadingBlock slide={slide} />
        </div>
        <div className="order-3 md:mt-4">
          <HeroDetailsBlock slide={slide} />
        </div>
      </div>

      {/* Central laboratory photograph */}
      <div className="order-2 md:col-start-2 md:row-start-1 lg:flex lg:h-full lg:items-center">
        <HeroImage image={slide.image} prioritizeLoad={prioritizeImage} />
      </div>
    </div>
  );
}
