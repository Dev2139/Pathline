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
  const image = <HeroImage image={slide.image} prioritizeLoad={prioritizeImage} />;

  if (!('headingLines' in slide)) {
    return <div className="h-[240px] sm:h-[340px] lg:h-full">{image}</div>;
  }

  // Desktop split: 24% content, 76% image.
  return (
    <div className="flex flex-col-reverse lg:grid lg:h-full lg:grid-cols-[24fr_76fr]">
      <div className="space-y-3.5 p-5 pb-12 lg:flex lg:flex-col lg:justify-center lg:pr-4">
        <HeroHeadingBlock slide={slide} />
        <HeroDetailsBlock slide={slide} />
      </div>
      <div className="h-[240px] sm:h-[340px] lg:h-full lg:min-h-0">{image}</div>
    </div>
  );
}
