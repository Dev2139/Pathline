import { describe, expect, it } from 'vitest';
import { DISEASE_CATEGORIES, DISEASE_TEST_SPECS } from './diseaseCatalogueData.js';

describe('Disease-wise catalogue specifications', () => {
  it('defines all 15 disease categories in exact display order', () => {
    expect(DISEASE_CATEGORIES).toHaveLength(15);
    expect(DISEASE_CATEGORIES.map((c) => c.displayOrder)).toEqual(
      Array.from({ length: 15 }, (_, idx) => idx + 1),
    );
    expect(new Set(DISEASE_CATEGORIES.map((c) => c.slug)).size).toBe(15);
  });

  it('defines all 37 unique tests mapped cleanly to the 15 categories', () => {
    expect(DISEASE_TEST_SPECS).toHaveLength(37);
    expect(new Set(DISEASE_TEST_SPECS.map((t) => t.code)).size).toBe(37);

    const categorySlugs = new Set(DISEASE_CATEGORIES.map((c) => c.slug));
    for (const test of DISEASE_TEST_SPECS) {
      expect(categorySlugs.has(test.diseaseCategorySlug)).toBe(true);
      expect(test.referenceUrl.startsWith('https://agilusdiagnostics.com/')).toBe(true);
      expect(test.parameterGroups.length).toBeGreaterThanOrEqual(1);
      const totalParams = test.parameterGroups.reduce((s, g) => s + g.parameters.length, 0);
      expect(totalParams).toBeGreaterThanOrEqual(1);
    }

    const expectedCounts = [5, 4, 3, 2, 3, 1, 3, 2, 3, 4, 2, 2, 1, 1, 1];
    const actualCounts = DISEASE_CATEGORIES.map(
      (cat) => DISEASE_TEST_SPECS.filter((t) => t.diseaseCategorySlug === cat.slug).length,
    );
    expect(actualCounts).toEqual(expectedCounts);
  });
});
