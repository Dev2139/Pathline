import type { HeroSlideImageConfig } from './heroSlidesConfig';

export function HeroImage({
  image,
  prioritizeLoad,
}: {
  image: HeroSlideImageConfig;
  prioritizeLoad: boolean;
}) {
  return (
    <img
      src={image.src}
      alt={image.alt}
      loading={prioritizeLoad ? 'eager' : 'lazy'}
      decoding={prioritizeLoad ? 'sync' : 'async'}
      draggable={false}
      className="h-full w-full object-contain"
      style={{ objectPosition: image.objectPosition }}
    />
  );
}
