import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HeroCarousel } from './HeroCarousel';
import { HeroSlide } from './HeroSlide';
import { HERO_SLIDES } from './heroSlidesConfig';

describe('HeroCarousel & HERO_SLIDES', () => {
  it('configures all four hero banners with unique IDs, images, and required copy', () => {
    expect(HERO_SLIDES).toHaveLength(4);
    expect(HERO_SLIDES.map((s) => s.id)).toEqual([
      'preventive-screening',
      'health-monitoring',
      'health-progress',
      'diagnostic-excellence',
    ]);

    const uniqueImages = new Set(HERO_SLIDES.map((s) => s.image.src));
    expect(uniqueImages.size).toBe(4);
    for (const slide of HERO_SLIDES) {
      expect(slide.image.src.endsWith('.webp')).toBe(true);
    }

    expect(HERO_SLIDES[0].checklistTests).toEqual([
      'HbA1c (Diabetes)',
      'Glucose Fasting',
      'PP (Post Prandial)',
      'Vitamin D 25 Hydroxy',
      'Vitamin B12 (Cyanocobalamin)',
      'Uric Acid',
    ]);
    expect(HERO_SLIDES[1].testInfo).toBe(
      'HbA1c · Ferritin · Iron Studies · ESR · CRP · Digital Reports',
    );
    expect(HERO_SLIDES[2].testCategories?.map((c) => c.label)).toEqual([
      'HbA1c',
      'Ferritin',
      'Iron Studies',
      'ESR',
      'CRP',
    ]);
    expect(HERO_SLIDES[3].testInfo).toBe(
      'HbA1c · Ferritin · Iron Studies · ESR · CRP · Digital Reports',
    );
  });

  it('renders full-width carousel, SVG decorative waves, stationary Quick Access, and indicators', () => {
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
    expect(html).toContain('Your Health, Made Simpler.');
    expect(html).toContain('Access essential diagnostic services, all in one place.');
    expect(html).toContain('Popular Tests');
    expect(html).toContain('Home Collection');
    expect(html).toContain('My Reports');
    expect(html).toContain('Nearby Labs');
    expect(html).toContain('role="tab"');
    expect(html).toContain('animate-qa-icon');
    expect(html).toContain('animate-qa-arrow');
    expect(html).not.toContain('Previous hero banner');
    expect(html).not.toContain('Next hero banner');
  });

  it('renders banners 2, 3, and 4 dynamically with curved underlines and deferred loading', () => {
    for (const slide of HERO_SLIDES.slice(1)) {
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
});
