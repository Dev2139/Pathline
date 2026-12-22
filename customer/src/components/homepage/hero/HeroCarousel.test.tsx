import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HeroCarousel } from './HeroCarousel';
import { HeroSlide } from './HeroSlide';
import { HERO_SLIDES, type HeroContentSlide } from './heroSlidesConfig';

const CONTENT_SLIDES = HERO_SLIDES.filter((s): s is HeroContentSlide => 'headingLines' in s);
const IMAGE_ONLY_SLIDES = HERO_SLIDES.filter((s) => !('headingLines' in s));

describe('HeroCarousel & HERO_SLIDES', () => {
  it('configures four content banners and two image-only banners with unique images', () => {
    expect(IMAGE_ONLY_SLIDES).toHaveLength(2);
    expect(CONTENT_SLIDES.map((s) => s.id)).toEqual([
      'preventive-screening',
      'health-monitoring',
      'health-progress',
      'diagnostic-excellence',
    ]);

    const uniqueImages = new Set(HERO_SLIDES.map((s) => s.image.src));
    expect(uniqueImages.size).toBe(HERO_SLIDES.length);
    for (const slide of CONTENT_SLIDES) {
      expect(slide.image.src.endsWith('.webp')).toBe(true);
    }

    expect(CONTENT_SLIDES[0]!.checklistTests).toEqual([
      'HbA1c (Diabetes)',
      'Glucose Fasting',
      'PP (Post Prandial)',
      'Vitamin D 25 Hydroxy',
      'Vitamin B12 (Cyanocobalamin)',
      'Uric Acid',
    ]);
    expect(CONTENT_SLIDES[1]!.testInfo).toBe(
      'HbA1c · Ferritin · Iron Studies · ESR · CRP · Digital Reports',
    );
    expect(CONTENT_SLIDES[2]!.testCategories?.map((c) => c.label)).toEqual([
      'HbA1c',
      'Ferritin',
      'Iron Studies',
      'ESR',
      'CRP',
    ]);
    expect(CONTENT_SLIDES[3]!.testInfo).toBe(
      'HbA1c · Ferritin · Iron Studies · ESR · CRP · Digital Reports',
    );
  });

  it('renders the carousel with stationary Quick Access outside it, and indicators', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HeroCarousel />
      </MemoryRouter>,
    );

    expect(html).toContain('Pathline Diagnostics highlights');
    expect(html).toContain('Test, Don’t Guess');
    expect(html).toContain('Your Health');
    expect(html).toContain('HbA1c (Diabetes)');
    expect(html).toContain('Reports in 12 Hours');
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

  it('renders the remaining content banners with deferred loading', () => {
    for (const slide of CONTENT_SLIDES.slice(1)) {
      const html = renderToStaticMarkup(<HeroSlide slide={slide} prioritizeImage={false} />).replace(
        /&amp;/g,
        '&',
      );
      expect(html).toContain(slide.highlightedText);
      expect(html).toContain(slide.description);
      expect(html).toContain(slide.image.src);
      expect(html).toContain('loading="lazy"');
      for (const feat of slide.features) {
        expect(html).toContain(feat.label);
      }
    }
  });

  it('renders image-only banners without any text content', () => {
    for (const slide of IMAGE_ONLY_SLIDES) {
      const html = renderToStaticMarkup(<HeroSlide slide={slide} prioritizeImage={false} />);
      expect(html).toContain(slide.image.src);
      expect(html).not.toContain('<h1');
      expect(html).not.toContain('<p');
    }
  });
});
