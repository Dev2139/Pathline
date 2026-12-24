import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HeroCarousel } from './HeroCarousel';
import { HeroSlide } from './HeroSlide';
import { HERO_SLIDES } from './heroSlidesConfig';

describe('HeroCarousel & HERO_SLIDES', () => {
  it('uses five unique full-width Cloudinary banners in order', () => {
    expect(HERO_SLIDES).toHaveLength(5);
    expect(new Set(HERO_SLIDES.map((slide) => slide.image.src)).size).toBe(5);
    for (const slide of HERO_SLIDES) {
      expect(slide.image.src).toMatch(
        /^https:\/\/res[.]cloudinary[.]com\/urzka7oz\/image\/upload\/.*[.]webp$/,
      );
      expect(slide).not.toHaveProperty('headingLines');
    }
  });

  it('renders the carousel with stationary Quick Access outside it, and indicators', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HeroCarousel />
      </MemoryRouter>,
    );

    expect(html).toContain('Pathline Diagnostics highlights');
    expect(html).toContain('aspect-[1717/916] w-full');
    expect(html).toContain('aria-label="Explore Packages"');
    expect(html).not.toContain('Chat on WhatsApp');
    expect(HERO_SLIDES.map((slide) => slide.id)).toEqual([
      'world-class-diagnostics',
      'doorstep-care',
      'pathline-lab',
      'precision-testing',
      'advanced-diagnostics',
    ]);
    expect(html).toContain('hero-quick-access');
    expect(html).toContain('md:divide-y');
    expect(html).toContain('object-contain');
    expect(html).toContain(HERO_SLIDES[0].image.src);
    expect(html).toContain('loading="eager"');
    expect(html.indexOf('</section>')).toBeLessThan(html.indexOf('aria-label="Quick Access"'));
    expect(html).toContain('Popular Tests');
    expect(html).toContain('Home Collection');
    expect(html).toContain('My Reports');
    expect(html).toContain('Nearby Labs');
    expect(html).toContain('role="tab"');
    expect(html).toContain('animate-qa-icon');
    expect(html).not.toContain('Previous hero banner');
    expect(html).not.toContain('Next hero banner');
  });

  it('renders image-only banners without any text content', () => {
    for (const slide of HERO_SLIDES) {
      const html = renderToStaticMarkup(<HeroSlide slide={slide} prioritizeImage={false} />);
      expect(html).toContain(slide.image.src);
      expect(html).toContain('loading="lazy"');
      expect(html).not.toContain('<h1');
      expect(html).not.toContain('<p');
    }
  });
});
