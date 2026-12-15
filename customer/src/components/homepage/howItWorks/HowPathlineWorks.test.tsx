import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HowPathlineWorks } from './HowPathlineWorks';
import { PATHLINE_JOURNEY_STEPS } from './journeyConfig';

describe('HowPathlineWorks', () => {
  it('defines six unique ordered journey steps from 01 to 06', () => {
    expect(PATHLINE_JOURNEY_STEPS).toHaveLength(6);
    expect(PATHLINE_JOURNEY_STEPS.map((s) => s.stepNumber)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
    ]);
    expect(PATHLINE_JOURNEY_STEPS.map((s) => s.label)).toEqual([
      'BOOK',
      'TRACK',
      'COLLECT',
      'HANDOVER',
      'TEST',
      'REPORT',
    ]);
    const uniqueImages = new Set(PATHLINE_JOURNEY_STEPS.map((s) => s.imageSrc));
    expect(uniqueImages.size).toBe(6);
  });

  it('renders header, pill badge, semantic lists, and all six steps with accessible alt text', () => {
    const html = renderToStaticMarkup(<HowPathlineWorks />);

    expect(html).toContain('How Pathline Works');
    expect(html).toContain('6-Step Health Journey');
    expect(html).toContain('aria-labelledby="how-pathline-works-heading"');
    expect(html).toContain('<ol');

    for (const step of PATHLINE_JOURNEY_STEPS) {
      expect(html).toContain(step.stepNumber);
      expect(html).toContain(step.label);
      expect(html).toContain(step.title);
      expect(html).toContain(step.featureLabel);
      expect(html).toContain(`alt="${step.imageAlt}"`);
    }

    expect(html).not.toContain('>STEP<');
  });
});
