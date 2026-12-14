import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getDiseaseCategoryIcon } from '../health/diseaseCategoryIcons';
import { paginateCategories, sortCategoriesByDisplayOrder } from './categoryPagination';

describe('Explore Health Checkup Packages mobile & desktop pagination', () => {
  const sampleCategories = Array.from({ length: 15 }, (_, idx) => ({
    id: `cat-${idx + 1}`,
    name: `Category ${idx + 1}`,
    displayOrder: 15 - idx,
  }));

  it('sorts categories by configured displayOrder ascending', () => {
    const sorted = sortCategoriesByDisplayOrder(sampleCategories);
    expect(sorted[0]?.displayOrder).toBe(1);
    expect(sorted[0]?.name).toBe('Category 15');
    expect(sorted[14]?.displayOrder).toBe(15);
  });

  it('paginates 15 categories as 1-8 of 15 and 9-15 of 15 with 1 empty slot on page 2', () => {
    const page1 = paginateCategories(sampleCategories, 0, 8);
    expect(page1.totalPages).toBe(2);
    expect(page1.page).toBe(0);
    expect(page1.startIndex + 1).toBe(1);
    expect(page1.endIndex).toBe(8);
    expect(page1.totalCount).toBe(15);
    expect(page1.items).toHaveLength(8);
    expect(page1.emptySlots).toBe(0);

    const page2 = paginateCategories(sampleCategories, 1, 8);
    expect(page2.page).toBe(1);
    expect(page2.startIndex + 1).toBe(9);
    expect(page2.endIndex).toBe(15);
    expect(page2.items).toHaveLength(7);
    expect(page2.emptySlots).toBe(1);
  });

  it('adapts dynamically when additional categories are added or removed', () => {
    const seventeen = [
      ...sampleCategories,
      { id: 'cat-16', name: 'Category 16', displayOrder: 16 },
      { id: 'cat-17', name: 'Category 17', displayOrder: 17 },
    ];
    const page3 = paginateCategories(seventeen, 2, 8);
    expect(page3.totalPages).toBe(3);
    expect(page3.startIndex + 1).toBe(17);
    expect(page3.endIndex).toBe(17);
    expect(page3.items).toHaveLength(1);
    expect(page3.emptySlots).toBe(7);

    // Clamps cleanly when active categories shrink
    const clamped = paginateCategories(sampleCategories.slice(0, 6), 5, 8);
    expect(clamped.totalPages).toBe(1);
    expect(clamped.page).toBe(0);
    expect(clamped.endIndex).toBe(6);
  });

  it('renders crisp SVG medical icons for all 15 disease categories and fallback slugs', () => {
    const slugs = [
      'blood-disorders-anemia',
      'diabetes-blood-sugar-disorders',
      'thyroid-disorders',
      'liver-diseases',
      'kidney-renal-disorders',
      'combined-liver-kidney-assessment',
      'cholesterol-cardiovascular-risk-disorders',
      'urinary-tract-kidney-infections',
      'fertility-reproductive-hormonal-disorders',
      'infectious-communicable-diseases',
      'inflammatory-autoimmune-diseases',
      'vitamin-deficiency-bone-health',
      'allergy-immunological-disorders',
      'blood-group-transfusion-testing',
      'adrenal-hormonal-disorders',
    ];
    const svgs = slugs.map((slug) => {
      const Icon = getDiseaseCategoryIcon(undefined, slug);
      return renderToStaticMarkup(React.createElement(Icon));
    });
    for (const svg of svgs) {
      expect(svg).toContain('<svg');
      expect(svg).toContain('viewBox="0 0 24 24"');
    }
    expect(new Set(svgs).size).toBe(15);

    const FallbackIcon = getDiseaseCategoryIcon(undefined, 'unconfigured-future-category');
    expect(renderToStaticMarkup(React.createElement(FallbackIcon))).toContain('<svg');
  });
});
